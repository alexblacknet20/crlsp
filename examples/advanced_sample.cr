# Advanced Crystal sample for testing advanced features

require "json"
require "http"
require "file_utils"

abstract class Animal
  abstract def make_sound : String
  abstract def move : String

  def info
    "#{self.class}: #{make_sound}, #{move}"
  end
end

class Dog < Animal
  def make_sound
    "Woof!"
  end

  def move
    "Runs on four legs"
  end

  def fetch(item : String) : String
    "Fetching #{item}..."
  end
end

class Cat < Animal
  def make_sound
    "Meow!"
  end

  def move
    "Prowls silently"
  end

  def scratch(furniture : String) : String
    "Scratching #{furniture}... oops!"
  end
end

# Generic container
struct Container(T)
  getter items : Array(T)

  def initialize
    @items = [] of T
  end

  def add(item : T) : self
    @items << item
    self
  end

  def find(&block : T -> Bool) : T?
    @items.find(&block)
  end

  def each(&block : T ->)
    @items.each(&block)
  end
end

# Type alias for complex types
alias UserData = NamedTuple(name: String, age: Int32, email: String?)

class UserService
  @users = Container(UserData).new

  def add_user(name : String, age : Int32, email : String? = nil)
    @users.add({name: name, age: age, email: email})
  end

  def find_user(name : String) : UserData?
    @users.find { |user| user[:name] == name }
  end

  def adult_users : Array(UserData)
    @users.items.select { |user| user[:age] >= 18 }
  end
end

# Enum for status
enum Status
  Pending
  Active
  Inactive
  Suspended
end

# Class with macros
class Model
  macro property(name, type)
    def {{name.id}} : {{type.id}}
      @{{name.id}}
    end

    def {{name.id}}=(value : {{type.id}})
      @{{name.id}} = value
    end
  end

  property id : Int32
  property status : Status

  def initialize(@id : Int32)
    @status = Status::Pending
  end

  property name : String
  property created_at : Time
end

# Exception handling
class APIError < Exception
  getter status_code : Int32

  def initialize(message : String, @status_code : Int32 = 500)
    super(message)
  end
end

# Async operations using fibers
def fetch_data(url : String) : String
  spawn do
    HTTP::Client.get(url).body
  end.receive
rescue ex
  raise APIError.new("Failed to fetch data: #{ex.message}")
end

# File operations
def process_file(path : String) : Hash(String, String)
  unless File.exists?(path)
    raise APIError.new("File not found: #{path}", 404)
  end

  content = File.read(path)
  {
    "filename" => File.basename(path),
    "size"     => content.size.to_s,
    "lines"    => content.lines.size.to_s
  }
end

# Duck typing example
def describe(item)
  if item.responds_to?(:to_s)
    item.to_s
  else
    "Unknown item"
  end
end

# Reflection-like behavior
def get_class_info(cls : Class)
  {
    "name" => cls.name,
    "methods" => cls.methods.map(&.to_s),
    "ancestors" => cls.ancestors.map(&.to_s)
  }
end

# Main test function
def test_features
  # Test inheritance
  animals = [Dog.new, Cat.new] as Animal[]
  animals.each { |animal| puts animal.info }

  # Test generics
  container = Container(String).new
  container.add("Hello").add("World").add("Crystal")
  puts "Container items: #{container.items.join(", ")}"

  # Test service
  service = UserService.new
  service.add_user("Alice", 30, "alice@example.com")
  service.add_user("Bob", 17)

  puts "Adult users: #{service.adult_users.size}"

  # Test macro
  model = Model.new(1)
  model.name = "Test Model"
  model.created_at = Time.utc
  puts "Model: #{model.name} (#{model.status})"

  # Test enum
  model.status = Status::Active
  puts "Model status: #{model.status}"

  # Test error handling
  begin
    process_file("nonexistent.txt")
  rescue ex : APIError
    puts "API Error: #{ex.message} (#{ex.status_code})"
  end

  # Test reflection-like info
  puts "String class info: #{get_class_info(String)}"
end

# Run tests if this file is executed directly
test_features if PROGRAM_NAME.includes?("advanced_sample")